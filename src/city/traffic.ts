import type { Frustum, Vector3 } from "three";
import { Matrix4 } from "three";
import { clamp, dice, dist, TAU } from "../worldKit";
import type { Car, CarKind, Make, Motorcade } from "./cars";
import { HUES, having, someone } from "./crowd";
import type { Crowd, Someone } from "./crowd";
import { lightAhead, LINES } from "./plan";

// Everybody else on the road. Each goes round and round a few blocks, keeps to
// the right, stops where the light is red and for whoever is before him, and
// goes round what somebody has left in the middle of the street.
// Scooters squeeze past the cars at a red light and wait in the box before
// them, as they do in all of Taiwan.

// Around some blocks, with round corners: how far along, to a place and a heading
type Box = [left: number, top: number, right: number, bottom: number];
type Stand = { x: number; z: number; heading: number; left: number };
function lap(box: Box, r: number, s: number, out: Stand) {
  const left = box[0];
  const top = box[1];
  const right = box[2];
  const bottom = box[3];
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
      // How far to the next corner; below 0 in one
      out.left = long - s;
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
      out.left = -1;
      return out;
    }
    s -= bow;
  }
}

export type Driver = {
  car: Car;
  box: Box;
  lane: number; // how far from the middle of the street
  s: number;
  speed: number;
  want: number;
  x: number;
  z: number;
  heading: number;
  rolled: number;
  off: number; // to the right of his lane
  yaw: number; // how far he is turned towards it
  waits: number; // where he likes to wait before a light, if he may choose
  stuck: number; // for how long he has stood without a reason
  at: Someone; // at the wheel, or in the saddle
  dry: Pick<Someone, "things" | "shirt">; // and what he wears without rain
  soon: number; // how hard it has to rain before he stops to put on a coat
};

const paints = [
  "#e9b11c",
  "#e9b11c",
  "#e9b11c",
  "#d9dbdc",
  "#23272e",
  "#7c1f22",
  "#44607c",
  "#b9bcc0",
  "#f0efe9",
];
const saddles = [
  "#e9e6dc",
  "#b3202a",
  "#1c4f94",
  "#23262b",
  "#5f8a72",
  "#d99a2b",
];

// How fast one may go at most, to come to a stop in that many metres
const stopIn = (free: number, pull: number) =>
  free > 0 ? Math.sqrt(2 * pull * free) : 0;
const near = (from: number, to: number) => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

export function makeTraffic(
  motorcade: Motorcade,
  crowd: Crowd,
  share: number, // of all that there could be
  horn: (x: number, z: number) => void,
) {
  const roll = dice(815);
  const all: Driver[] = [];
  const of = <T>(list: readonly T[]) => list[Math.floor(roll() * list.length)];
  // A few blocks to go round, near a place if there is one
  const lapOf = (driver: Driver, near2?: { x: number; z: number }) => {
    const start = (v?: number) =>
      v === undefined
        ? Math.floor(roll() * 5)
        : clamp(Math.round((v + 168) / 84) + Math.floor(roll() * 3) - 1, 0, 4);
    const [i, j] = [start(near2?.x), start(near2?.z)];
    const [w, h] = [1 + Math.floor(roll() * 2), 1 + Math.floor(roll() * 2)];
    const { lane } = driver;
    driver.box = [
      LINES[i] + lane,
      LINES[j] + lane,
      LINES[Math.min(5, i + w)] - lane,
      LINES[Math.min(5, j + h)] - lane,
    ];
    driver.s = roll() * 900;
  };
  const add = (kind: CarKind, dye: string) => {
    const scooter = kind === "scooter";
    const at = someone(roll, {
      move: scooter ? "ride" : "drive",
      things: scooter ? having("helmet") : 0,
    });
    if (at.size < 0.85) at.size = 0.95;
    if (scooter && roll() < 0.3) at.things |= having("pack");
    // No black or grey ones: he wants to be seen when it rains
    if (scooter && at.hue % 4 === 3) at.hue -= 1;
    const driver: Driver = {
      car: motorcade.add(kind, dye),
      box: [0, 0, 1, 1],
      lane: scooter ? 4.25 + roll() * 0.35 : 2.7,
      s: 0,
      speed: 0,
      want: scooter
        ? 8 + roll() * 4
        : kind === "taxi"
          ? 8 + roll() * 5
          : 7 + roll() * 2,
      x: 0,
      z: 0,
      heading: 0,
      rolled: 0,
      off: 0,
      yaw: 0,
      waits: scooter ? 1.1 + roll() * 4 : 0,
      stuck: 0,
      at,
      dry: { things: at.things, shirt: at.shirt },
      soon: 0.2 + roll() * 0.5,
    };
    lapOf(driver);
    all.push(driver);
  };
  const several = (many: number, kind: CarKind, dye: () => string) => {
    for (let k = 0; k < Math.round(many * share); k++) add(kind, dye());
  };
  several(24, "taxi", () => of(paints));
  several(4, "van", () => "#dfe3e6");
  several(3, "bus", () => of(["#f2f4f2", "#cfe8d8"]));
  several(3, "truck", () => "#1f5fae");
  several(34, "scooter", () => of(saddles));
  // The one that everybody runs after
  add("garbage", "#f0b41c");
  const truck = all[all.length - 1];
  truck.want = 4.6;

  const onLap: Stand = { x: 0, z: 0, heading: 0, left: 0 };
  const bend = (driver: Driver) => 7.3 - driver.lane;
  type Thing = { x: number; z: number };
  type Block = Thing & {
    heading: number;
    stood: number; // for how many seconds
    car: { make: Pick<Make, "length" | "width"> };
  };
  const step = (
    dt: number,
    time: number,
    me: Thing, // the lion, wherever he is
    blocks: readonly Block[], // he himself, and all that he could drive
    crossing: readonly Thing[],
    rain: number,
  ) => {
    for (const driver of all) {
      if (driver.car.kind === "scooter") {
        const { at, dry, soon } = driver;
        const wet = rain > soon;
        const coat = having("cape");
        if (wet !== !!(at.things & coat)) {
          at.things = wet ? (dry.things & ~having("pack")) | coat : dry.things;
          at.shirt = wet ? HUES[at.hue] : dry.shirt;
        }
      }
      const { box, car } = driver;
      const { make, kind } = car;
      const r = bend(driver);
      const scooter = kind === "scooter";
      const turn = lap(box, r, driver.s + 3, onLap).heading;
      const { heading, left } = lap(box, r, driver.s, onLap);
      const s = Math.sin(heading);
      const c = Math.cos(heading);
      // To the right of where he goes is -cos, sin
      const x = onLap.x - c * driver.off;
      const z = onLap.z + s * driver.off;
      if (dist(x - me.x, z - me.z) > 165) {
        // Nobody sees him any more: he comes along another street
        for (let tries = 0; tries < 8; tries++) {
          lapOf(driver, me);
          lap(driver.box, r, driver.s, onLap);
          const far = dist(onLap.x - me.x, onLap.z - me.z);
          if (far > 85 && far < 150) break;
        }
        driver.off = 0;
        continue;
      }
      // How far he may go: to whoever is before him, to a red light, slowly
      // round a corner. From how far to how fast. Everybody looks at everybody
      // here, thousands of times a second: no functions, no lists
      let limit = driver.want;
      const sight = left < 0 ? 7 : 26; // in a corner one sees less far
      let aside = 0;
      let round = false; // something that stands in his way
      let shut = false; // for as long as it moves, or has just stopped
      for (const block of blocks) {
        const dx = block.x - onLap.x;
        const dz = block.z - onLap.z;
        if (Math.abs(dx) > 30 || Math.abs(dz) > 30) continue;
        // How long and how wide it lies in his way
        const { width, length } = block.car.make;
        const sin = Math.abs(Math.sin(block.heading - heading));
        const cos = Math.abs(Math.cos(block.heading - heading));
        const room = make.length + cos * length + sin * width;
        const clear = make.width + sin * length + cos * width + 0.3;
        const ahead = dx * s + dz * c;
        const right = dz * s - dx * c;
        if (ahead < -room - 1 || ahead > 28 || Math.abs(right) > clear + 3)
          continue;
        if (left < 0 && ahead > 7 + room) continue;
        const free = ahead - room - 1.1;
        const close = Math.abs(right - driver.off) < clear;
        // Round it, if it is not only waiting: towards the middle of the
        // street as far as nobody comes, or along the kerb
        const over = right - clear;
        const under = right + clear;
        const beside = over > 0 || under < 0;
        const past = beside
          ? 0
          : over > -driver.lane - 0.35
            ? over
            : driver.lane + under + make.width < 6.1
              ? under
              : 0;
        if ((past || beside) && block.stood > 2.5) {
          if (past) {
            aside = past;
            round = true;
          }
          if (close && ahead > 0)
            limit = Math.min(
              limit,
              Math.max(2.4, Math.sqrt(8 * Math.max(0, free))),
            );
        } else if (close && ahead > 0) {
          limit = Math.min(limit, stopIn(free, 5));
          shut ||= free < 1;
        }
      }
      let held = shut;
      let queues = false; // behind somebody who goes the same way
      let least = -9; // how far to either side there is room
      let most = 9;
      for (const other of all) {
        const dx = other.x - x;
        const dz = other.z - z;
        if (Math.abs(dx) > 28 || Math.abs(dz) > 28 || other === driver)
          continue;
        const { width, length } = other.car.make;
        const wide = make.width + width;
        const long = make.length + length;
        const ahead = dx * s + dz * c;
        const right = dz * s - dx * c;
        // Side by side, neither moves over into the other
        if (Math.abs(ahead) < long) {
          if (right > 0) most = Math.min(most, driver.off + right - wide - 0.1);
          else least = Math.max(least, driver.off + right + wide + 0.1);
        }
        if (ahead <= 0 || ahead > 26 || Math.abs(right) > wide - 0.12) continue;
        const free = ahead - long - (scooter ? 0.35 : 0.9);
        if (free > sight) continue;
        limit = Math.min(limit, stopIn(free, 5));
        if (free < 1) {
          held = true;
          queues ||= Math.cos(other.heading - heading) > 0.7;
        }
      }
      for (const walker of crossing) {
        const dx = walker.x - x;
        const dz = walker.z - z;
        const ahead = dx * s + dz * c;
        if (ahead <= 0 || ahead > 26) continue;
        if (Math.abs(dz * s - dx * c) > make.width + 0.7) continue;
        const free = ahead - make.length - 1.4;
        if (free > sight) continue;
        limit = Math.min(limit, stopIn(free, 5));
        if (free < 1) held = true;
      }
      if (shut && driver.speed > 5) horn(x, z);
      let red = false;
      if (left > 0) {
        // About 4.4 m/s in the bend itself
        limit = Math.min(limit, stopIn(left + 3.2, 3));
        const light = lightAhead(x, z, s, c, time);
        if (light) {
          const { to, lamp: now } = light;
          // Cars stop before the box that is for scooters
          const gap =
            to -
            (scooter ? 13.9 + (driver.waits % 1.6) * 1.2 : 17.5 + make.length);
          const brakes = (driver.speed * driver.speed) / 12;
          if (
            now !== "green" &&
            gap > -0.8 &&
            (now === "red" || gap > brakes)
          ) {
            limit = Math.min(limit, stopIn(gap, 4));
            red = gap < 34;
            // Into the box, wherever he likes to wait
            if (!round)
              aside =
                scooter && to < 18.8 ? driver.waits - driver.lane : driver.off;
          }
        }
      }
      const slides = (red ? 0.55 : 0.24) * driver.speed * dt;
      const slid = clamp(
        aside - driver.off,
        Math.max(-slides, Math.min(0, least - driver.off)),
        Math.min(slides, Math.max(0, most - driver.off)),
      );
      driver.off += slid;
      driver.yaw +=
        (-0.8 * Math.atan2(slid, driver.speed * dt + 0.001) - driver.yaw) *
        Math.min(1, dt * 5);
      // Two who wait for each other would wait for ever
      if (driver.speed < 0.3 && !red && !shut && !queues) driver.stuck += dt;
      else driver.stuck = Math.max(0, driver.stuck - dt * 3);
      if (driver.stuck > 7) limit = Math.max(limit, 3);
      if (driver.stuck > 9) driver.stuck = 0;
      if (limit < 0.35) limit = 0;
      driver.speed += clamp(
        limit - driver.speed,
        -14 * dt,
        (scooter ? 5 : 3) * dt,
      );
      driver.speed = Math.max(0, driver.speed);
      driver.s += driver.speed * dt;
      driver.rolled += driver.speed * dt;
      driver.x = x;
      driver.z = z;
      driver.heading = heading;
      car.root.position.set(x, 0, z);
      const wheel = near(heading, turn);
      car.root.rotation.set(
        0,
        heading + driver.yaw,
        scooter
          ? driver.speed < 0.2
            ? 0
            : clamp(wheel * driver.speed * 0.09, -0.4, 0.4)
          : 0,
      );
      car.brake.value =
        limit < driver.speed - 0.6 ||
        (held && limit < 0.5) ||
        (red && driver.speed < 1)
          ? 1
          : 0;
      car.steer(wheel * 0.8, driver.rolled);
    }
  };

  const seat = new Matrix4();
  const draw = (eye: Vector3, view: Frustum, reach: number, zoom: number) => {
    for (const { car, at, x, z } of all) {
      const scooter = car.kind === "scooter";
      // Behind dark glass one sees them only from close by
      const far = dist(x - eye.x, z - eye.z);
      if (far > (scooter ? reach : 34)) continue;
      car.root.updateMatrix();
      const [sx, sy, sz] = car.make.seat;
      seat.makeScale(at.size, at.size, at.size).setPosition(sx, sy, sz);
      at.place.multiplyMatrices(car.root.matrix, seat);
      crowd.put(at, eye, view, reach, zoom);
    }
  };
  return { all, truck, step, draw };
}
