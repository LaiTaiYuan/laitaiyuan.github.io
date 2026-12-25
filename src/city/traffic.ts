import type { Frustum, Vector3 } from "three";
import { Matrix4 } from "three";
import { clamp, dice, TAU } from "../worldKit";
import type { Car, CarKind, Motorcade } from "./cars";
import { having, someone } from "./crowd";
import type { Crowd, Someone } from "./crowd";
import { lamp, LINES } from "./plan";

// Everybody else on the road. Each goes round and round a few blocks, keeps to
// the right, stops where the light is red and for whoever is before him.
// Scooters squeeze past the cars at a red light and wait in the box before
// them, as they do in all of Taiwan.

// Around some blocks, with round corners: how far along, to a place and a heading
type Box = [left: number, top: number, right: number, bottom: number];
type Stand = { x: number; z: number; heading: number; left: number };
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
  waits: number; // where he likes to wait before a light, if he may choose
  stuck: number; // for how long he has stood without a reason
  at: Someone; // at the wheel, or in the saddle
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

const near = (from: number, to: number) => {
  let d = (to - from) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

export function makeTraffic(
  motorcade: Motorcade,
  crowd: Crowd,
  coarse: boolean,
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
      waits: scooter ? 1.1 + roll() * 4 : 0,
      stuck: 0,
      at,
    };
    lapOf(driver);
    all.push(driver);
  };
  for (let k = 0; k < (coarse ? 12 : 24); k++) add("taxi", of(paints));
  for (let k = 0; k < (coarse ? 2 : 4); k++) add("van", "#dfe3e6");
  for (let k = 0; k < (coarse ? 1 : 3); k++)
    add("bus", of(["#f2f4f2", "#cfe8d8"]));
  for (let k = 0; k < (coarse ? 1 : 3); k++) add("truck", "#1f5fae");
  for (let k = 0; k < (coarse ? 14 : 34); k++) add("scooter", of(saddles));
  // The one that everybody runs after
  add("garbage", "#f0b41c");
  const truck = all[all.length - 1];
  truck.want = 4.6;

  const closest = (v: number) =>
    LINES.reduce(
      (best, line, n) =>
        Math.abs(line - v) < Math.abs(LINES[best] - v) ? n : best,
      0,
    );
  const onLap: Stand = { x: 0, z: 0, heading: 0, left: 0 };
  const bend = (driver: Driver) => 7.3 - driver.lane;
  type Thing = { x: number; z: number };
  const step = (
    dt: number,
    time: number,
    me: Thing,
    crossing: readonly Thing[],
  ) => {
    for (const driver of all) {
      const { box, car } = driver;
      const { make, kind } = car;
      const r = bend(driver);
      const scooter = kind === "scooter";
      const turn = lap(box, r, driver.s + 3, onLap).heading;
      const { heading, left } = lap(box, r, driver.s, onLap);
      const [s, c] = [Math.sin(heading), Math.cos(heading)];
      // To the right of where he goes is -cos, sin
      const x = onLap.x - c * driver.off;
      const z = onLap.z + s * driver.off;
      if (Math.hypot(x - me.x, z - me.z) > 165) {
        // Nobody sees him any more: he comes along another street
        for (let tries = 0; tries < 8; tries++) {
          lapOf(driver, me);
          lap(driver.box, r, driver.s, onLap);
          const far = Math.hypot(onLap.x - me.x, onLap.z - me.z);
          if (far > 85 && far < 150) break;
        }
        driver.off = 0;
        continue;
      }
      // How far he may go: to whoever is before him, to a red light, slowly
      // round a corner. From how far to how fast
      let limit = driver.want;
      const until = (free: number, pull = 5) => {
        limit = Math.min(limit, Math.sqrt(2 * pull * Math.max(0, free)));
      };
      const before = (dx: number, dz: number, wide: number, room: number) => {
        const ahead = dx * s + dz * c;
        if (ahead <= 0 || ahead > 26 || Math.abs(dx * c - dz * s) > wide)
          return false;
        // In a corner one sees less far
        if (left < 0 && ahead > 7 + room) return false;
        until(ahead - room);
        return ahead - room < 1;
      };
      const mine = before(
        me.x - x,
        me.z - z,
        make.width + 0.8,
        make.length + 1.6,
      );
      let held = mine;
      for (const other of all) {
        if (other === driver) continue;
        const [dx, dz] = [other.x - x, other.z - z];
        if (Math.abs(dx) > 28 || Math.abs(dz) > 28) continue;
        const { width, length } = other.car.make;
        held =
          before(
            dx,
            dz,
            make.width + width - 0.12,
            make.length + length + (scooter ? 0.35 : 0.9),
          ) || held;
      }
      for (const walker of crossing)
        held =
          before(
            walker.x - x,
            walker.z - z,
            make.width + 0.7,
            make.length + 1.4,
          ) || held;
      if (mine && driver.speed > 5) horn(x, z);
      let red = false;
      let aside = 0;
      if (left > 0) {
        until(left + 3.2, 3); // about 4.4 m/s in the bend itself
        const ns = Math.abs(c) > 0.5;
        const dir = Math.sign(ns ? c : s);
        const [p, q] = ns ? [z, x] : [x, z];
        const next = LINES.findIndex((line) => {
          const to = (line - p) * dir;
          return to > 11.5 && to < 84;
        });
        if (next >= 0) {
          const to = (LINES[next] - p) * dir;
          const mine2 = closest(q);
          // Cars stop before the box that is for scooters
          const gap =
            to -
            (scooter ? 13.9 + (driver.waits % 1.6) * 1.2 : 17.5 + make.length);
          const now = ns
            ? lamp(time, mine2, next, true).lamp
            : lamp(time, next, mine2, false).lamp;
          const brakes = (driver.speed * driver.speed) / 12;
          if (
            now !== "green" &&
            gap > -0.8 &&
            (now === "red" || gap > brakes)
          ) {
            until(gap, 4);
            red = gap < 34;
            // Into the box, wherever he likes to wait
            aside =
              scooter && to < 18.8 ? driver.waits - driver.lane : driver.off;
          }
        }
      }
      const slides = (red ? 0.55 : 0.2) * driver.speed * dt;
      driver.off += clamp(aside - driver.off, -slides, slides);
      // Two who wait for each other would wait for ever
      if (driver.speed < 0.3 && !red && !mine) driver.stuck += dt;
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
        heading,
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
      const far = Math.hypot(x - eye.x, z - eye.z);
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
